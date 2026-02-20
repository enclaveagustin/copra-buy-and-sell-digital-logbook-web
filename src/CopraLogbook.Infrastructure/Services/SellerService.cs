using CopraLogbook.Application.DTOs;
using CopraLogbook.Application.Interfaces;
using CopraLogbook.Domain.Entities;
using CopraLogbook.Domain.Exceptions;
using CopraLogbook.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace CopraLogbook.Infrastructure.Services;

public class SellerService : ISellerService
{
    private readonly AppDbContext _db;

    public SellerService(AppDbContext db) => _db = db;

    public async Task<PagedResponse<SellerResponse>> GetAllAsync(PagedRequest request)
    {
        var query = _db.Sellers.AsQueryable();

        if (!string.IsNullOrWhiteSpace(request.Search))
            query = query.Where(s => s.FullName.Contains(request.Search));

        var total = await query.CountAsync();
        var items = await query
            .OrderBy(s => s.FullName)
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(s => new SellerResponse(s.Id, s.FullName, s.Address, s.ContactNumber, s.CreatedAt))
            .ToListAsync();

        return new PagedResponse<SellerResponse>(items, total, request.Page, request.PageSize);
    }

    public async Task<SellerResponse> GetByIdAsync(Guid id)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.CreatedAt);
    }

    public async Task<SellerResponse> CreateAsync(CreateSellerRequest request, Guid userId)
    {
        var seller = new Seller
        {
            FullName = request.FullName,
            Address = request.Address,
            ContactNumber = request.ContactNumber,
            CreatedBy = userId
        };

        _db.Sellers.Add(seller);
        await _db.SaveChangesAsync();

        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.CreatedAt);
    }

    public async Task<SellerResponse> UpdateAsync(Guid id, UpdateSellerRequest request)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);

        seller.FullName = request.FullName;
        seller.Address = request.Address;
        seller.ContactNumber = request.ContactNumber;

        await _db.SaveChangesAsync();
        return new SellerResponse(seller.Id, seller.FullName, seller.Address, seller.ContactNumber, seller.CreatedAt);
    }

    public async Task DeleteAsync(Guid id)
    {
        var seller = await _db.Sellers.FindAsync(id)
            ?? throw new EntityNotFoundException("Seller", id);
        _db.Sellers.Remove(seller); // Soft-deleted by interceptor
        await _db.SaveChangesAsync();
    }
}
